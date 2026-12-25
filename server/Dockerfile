FROM python:3-alpine
WORKDIR /srv
COPY server.py ./
COPY app ./app
ENV HOST=0.0.0.0 PORT=8080 DATEN=/daten
RUN adduser -D -u 1000 handschrift && mkdir /daten && chown handschrift /daten
USER handschrift
VOLUME /daten
EXPOSE 8080
CMD ["python3", "server.py"]
